import React from 'react'
import { Chip, Icon } from '../expressive';

export default function Navigation({paths}: {paths: string[]}) {
    return (
        <nav className="flex gap-2 items-center">
            {paths.map((p, i) => (
                <span className="flex items-center gap-2">
                    <Chip icon={i === 0 ? "hard_disk" : "folder"} label={p} /> <Icon name="chevron_right" />
                </span>
            ))}
        </nav>
    )
}
